import { addDoc, collection, db, doc, getDocs, onSnapshot, updateDoc, writeBatch } from './firebase';
import { CallRenegotiation, CallSession, CallType, WebRtcSessionDescription } from '../types/chat.types';
import { callSignalingService } from './callSignalingService';

export type PeerConnectionState = RTCPeerConnectionState;

export interface WebRtcCallCallbacks {
  onLocalStream?: (stream: MediaStream) => void;
  onRemoteStream?: (stream: MediaStream) => void;
  onConnectionState?: (state: PeerConnectionState) => void;
}

interface ActivePeer {
  peerConnection: RTCPeerConnection;
  localStream: MediaStream;
  remoteStream: MediaStream;
  videoSender: RTCRtpSender | null;
  role: 'caller' | 'callee';
  callbacks: WebRtcCallCallbacks;
  localCandidatesReady: boolean;
  pendingLocalCandidates: RTCIceCandidateInit[];
  pendingRemoteCandidates: RTCIceCandidateInit[];
  seenRemoteCandidates: Set<string>;
  remoteDescriptionPromise: Promise<void> | null;
  unsubscribeCandidates: (() => void) | null;
  unsubscribeCall: (() => void) | null;
  lastRenegotiationOfferId: string | null;
  lastRenegotiationAnswerId: string | null;
  lastIceRestartAt: number;
  iceRestartTimer: number | null;
}

const DEFAULT_STUN_URLS = ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'];

function isValidIceUrl(url: string): boolean {
  return /^(stuns?|turns?):[^\s]+$/i.test(url.trim());
}

function parseIceUrls(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((url) => url.trim())
    .filter((url) => {
      if (!url) return false;
      if (!isValidIceUrl(url)) {
        console.warn(`[WebRTC] Ignoring invalid ICE URL "${url}". Expected stun:, stuns:, turn:, or turns: prefix.`);
        return false;
      }
      return true;
    });
}

function rtcConfiguration(): RTCConfiguration {
  const env = (import.meta as unknown as { env?: Record<string, string> }).env;
  if (env?.VITE_WEBRTC_ICE_SERVERS_JSON) {
    try {
      const parsed = JSON.parse(env.VITE_WEBRTC_ICE_SERVERS_JSON) as RTCIceServer[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const validServers = parsed
          .map((server) => {
            const urls = Array.isArray(server.urls)
              ? server.urls.map((u) => String(u).trim()).filter(isValidIceUrl)
              : typeof server.urls === 'string' && isValidIceUrl(server.urls)
                ? server.urls.trim()
                : [];
            return { ...server, urls };
          })
          .filter((server) => (Array.isArray(server.urls) ? server.urls.length > 0 : Boolean(server.urls)));

        if (validServers.length > 0) {
          return {
            iceServers: validServers,
            iceCandidatePoolSize: 10,
            bundlePolicy: 'max-bundle'
          };
        }
      }
    } catch (error) {
      console.warn('[WebRTC] Invalid VITE_WEBRTC_ICE_SERVERS_JSON, falling back to STUN/TURN env vars:', error);
    }
  }

  const configuredStun = parseIceUrls(env?.VITE_WEBRTC_STUN_URLS);

  const iceServers: RTCIceServer[] = [{
    urls: configuredStun.length ? configuredStun : DEFAULT_STUN_URLS
  }];

  const configuredTurn = parseIceUrls(env?.VITE_WEBRTC_TURN_URLS);

  if (configuredTurn.length) {
    iceServers.push({
      urls: configuredTurn,
      ...(env?.VITE_WEBRTC_TURN_USERNAME ? { username: env.VITE_WEBRTC_TURN_USERNAME } : {}),
      ...(env?.VITE_WEBRTC_TURN_CREDENTIAL ? { credential: env.VITE_WEBRTC_TURN_CREDENTIAL } : {})
    });
  }

  return {
    iceServers,
    iceCandidatePoolSize: 10,
    bundlePolicy: 'max-bundle'
  };
}

function createPeerConnection(): RTCPeerConnection {
  const config = rtcConfiguration();
  try {
    return new RTCPeerConnection(config);
  } catch (error) {
    console.warn('[WebRTC] Failed to construct RTCPeerConnection with configured ICE servers, falling back to default STUN:', error);
    return new RTCPeerConnection({
      iceServers: [{ urls: DEFAULT_STUN_URLS }],
      iceCandidatePoolSize: 10,
      bundlePolicy: 'max-bundle'
    });
  }
}

function candidateCollection(callId: string, role: 'caller' | 'callee'): string {
  return `calls/${callId}/${role}Candidates`;
}

function cleanCandidate(candidate: RTCIceCandidate): RTCIceCandidateInit {
  const value = candidate.toJSON();
  return {
    candidate: value.candidate || '',
    sdpMid: value.sdpMid ?? null,
    sdpMLineIndex: value.sdpMLineIndex ?? null,
    usernameFragment: value.usernameFragment ?? null
  };
}

class WebRtcCallService {
  private peers = new Map<string, ActivePeer>();
  private cancelledCalls = new Set<string>();
  private networkListenersAttached = false;

  private handleNetworkChange = () => {
    for (const [callId, peer] of this.peers.entries()) {
      if (peer.peerConnection.remoteDescription && peer.peerConnection.connectionState !== 'closed') {
        void this.renegotiate(callId, { iceRestart: true });
      }
    }
  };

  private attachNetworkListeners(): void {
    if (this.networkListenersAttached || typeof window === 'undefined') return;
    this.networkListenersAttached = true;
    window.addEventListener('online', this.handleNetworkChange);
    const nav = navigator as Navigator & {
      connection?: EventTarget & { addEventListener?: (type: string, listener: EventListener) => void; removeEventListener?: (type: string, listener: EventListener) => void };
    };
    nav.connection?.addEventListener?.('change', this.handleNetworkChange);
  }

  private detachNetworkListeners(): void {
    if (!this.networkListenersAttached || typeof window === 'undefined' || this.peers.size > 0) return;
    this.networkListenersAttached = false;
    window.removeEventListener('online', this.handleNetworkChange);
    const nav = navigator as Navigator & {
      connection?: EventTarget & { removeEventListener?: (type: string, listener: EventListener) => void };
    };
    nav.connection?.removeEventListener?.('change', this.handleNetworkChange);
  }

  private assertCallIsActive(callId: string): void {
    if (this.cancelledCalls.has(callId)) {
      throw new Error('Call setup was canceled.');
    }
  }

  public wasCallCancelled(callId: string): boolean {
    return this.cancelledCalls.has(callId);
  }

  private async createPeer(
    callId: string,
    callType: CallType,
    role: 'caller' | 'callee',
    callbacks: WebRtcCallCallbacks
  ): Promise<ActivePeer> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('This browser cannot access a microphone or camera. Open the app over HTTPS and allow device access.');
    }

    const localStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: callType === 'video' ? { facingMode: 'user' } : false
    });

    if (this.cancelledCalls.has(callId)) {
      localStream.getTracks().forEach((track) => track.stop());
      throw new Error('Call setup was canceled.');
    }

    const peerConnection = createPeerConnection();
    const activePeer: ActivePeer = {
      peerConnection,
      localStream,
      remoteStream: new MediaStream(),
      videoSender: null,
      role,
      callbacks,
      localCandidatesReady: false,
      pendingLocalCandidates: [],
      pendingRemoteCandidates: [],
      seenRemoteCandidates: new Set(),
      remoteDescriptionPromise: null,
      unsubscribeCandidates: null,
      unsubscribeCall: null,
      lastRenegotiationOfferId: null,
      lastRenegotiationAnswerId: null,
      lastIceRestartAt: 0,
      iceRestartTimer: null
    };
    this.peers.set(callId, activePeer);
    this.attachNetworkListeners();

    localStream.getTracks().forEach((track) => {
      const sender = peerConnection.addTrack(track, localStream);
      if (track.kind === 'video') {
        activePeer.videoSender = sender;
      }
    });
    callbacks.onLocalStream?.(localStream);
    callbacks.onRemoteStream?.(activePeer.remoteStream);

    peerConnection.ontrack = (event) => {
      if (!activePeer.remoteStream.getTracks().some((track) => track.id === event.track.id)) {
        activePeer.remoteStream.addTrack(event.track);
        callbacks.onRemoteStream?.(new MediaStream(activePeer.remoteStream.getTracks()));
      }
    };

    peerConnection.onicecandidate = (event) => {
      if (!event.candidate) return;
      const candidate = cleanCandidate(event.candidate);
      if (!activePeer.localCandidatesReady) {
        activePeer.pendingLocalCandidates.push(candidate);
        return;
      }
      void this.publishCandidate(callId, role, candidate);
    };

    peerConnection.oniceconnectionstatechange = () => {
      const state = peerConnection.iceConnectionState;
      if (state === 'connected' || state === 'completed') {
        if (activePeer.iceRestartTimer !== null) {
          window.clearTimeout(activePeer.iceRestartTimer);
          activePeer.iceRestartTimer = null;
        }
        return;
      }

      if (!peerConnection.remoteDescription) return;

      if (state === 'failed') {
        void this.renegotiate(callId, { iceRestart: true });
      } else if (state === 'disconnected' && activePeer.iceRestartTimer === null) {
        activePeer.iceRestartTimer = window.setTimeout(() => {
          activePeer.iceRestartTimer = null;
          if (
            this.peers.get(callId) === activePeer
            && (peerConnection.iceConnectionState === 'disconnected' || peerConnection.iceConnectionState === 'failed')
          ) {
            void this.renegotiate(callId, { iceRestart: true });
          }
        }, 1500);
      }
    };

    peerConnection.onconnectionstatechange = () => {
      callbacks.onConnectionState?.(peerConnection.connectionState);
    };

    return activePeer;
  }

  private async publishCandidate(
    callId: string,
    role: 'caller' | 'callee',
    candidate: RTCIceCandidateInit
  ): Promise<void> {
    try {
      await addDoc(collection(db, candidateCollection(callId, role)), candidate);
    } catch (error) {
      console.warn(`[WebRTC] Could not publish ${role} ICE candidate:`, error);
    }
  }

  private markLocalCandidatesReady(callId: string, peer: ActivePeer): void {
    peer.localCandidatesReady = true;
    const queued = peer.pendingLocalCandidates.splice(0);
    queued.forEach((candidate) => void this.publishCandidate(callId, peer.role, candidate));
  }

  private listenForRemoteCandidates(callId: string, peer: ActivePeer): void {
    const remoteRole = peer.role === 'caller' ? 'callee' : 'caller';
    peer.unsubscribeCandidates = onSnapshot(
      collection(db, candidateCollection(callId, remoteRole)),
      (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type !== 'added') return;
          const candidate = change.doc.data() as RTCIceCandidateInit;
          const key = JSON.stringify(candidate);
          if (peer.seenRemoteCandidates.has(key)) return;
          peer.seenRemoteCandidates.add(key);

          if (!peer.peerConnection.remoteDescription) {
            peer.pendingRemoteCandidates.push(candidate);
            return;
          }
          void this.addRemoteCandidate(peer, candidate);
        });
      },
      (error) => console.warn('[WebRTC] ICE candidate listener failed:', error)
    );
  }

  private async addRemoteCandidate(peer: ActivePeer, candidate: RTCIceCandidateInit): Promise<void> {
    try {
      await peer.peerConnection.addIceCandidate(candidate);
    } catch (error) {
      console.warn('[WebRTC] Could not apply remote ICE candidate:', error);
    }
  }

  private async flushRemoteCandidates(peer: ActivePeer): Promise<void> {
    const queued = peer.pendingRemoteCandidates.splice(0);
    for (const candidate of queued) {
      await this.addRemoteCandidate(peer, candidate);
    }
  }

  private async setRemoteDescription(
    peer: ActivePeer,
    description: WebRtcSessionDescription
  ): Promise<void> {
    if (peer.peerConnection.remoteDescription || peer.remoteDescriptionPromise) return;
    peer.remoteDescriptionPromise = peer.peerConnection
      .setRemoteDescription(description)
      .then(() => this.flushRemoteCandidates(peer))
      .finally(() => {
        peer.remoteDescriptionPromise = null;
      });
    await peer.remoteDescriptionPromise;
  }

  async startOutgoingCall(
    session: CallSession,
    callbacks: WebRtcCallCallbacks
  ): Promise<{ localStream: MediaStream; remoteStream: MediaStream }> {
    this.cancelledCalls.delete(session.id);
    const peer = await this.createPeer(session.id, session.callType, 'caller', callbacks);
    try {
      const offer = await peer.peerConnection.createOffer();
      this.assertCallIsActive(session.id);
      await peer.peerConnection.setLocalDescription(offer);
      this.assertCallIsActive(session.id);
      const description: WebRtcSessionDescription = {
        type: 'offer',
        sdp: offer.sdp || ''
      };

      await callSignalingService.createCall({
        ...session,
        status: 'ringing',
        offer: description
      });
      if (this.cancelledCalls.has(session.id)) {
        await callSignalingService.updateCallStatus(session.id, 'ended', {
          endedReason: 'canceled',
          endedAt: Date.now()
        });
        throw new Error('Call setup was canceled.');
      }
      this.markLocalCandidatesReady(session.id, peer);
      this.listenForRemoteCandidates(session.id, peer);
      this.listenForCallUpdates(session.id, peer);
      return { localStream: peer.localStream, remoteStream: peer.remoteStream };
    } catch (error) {
      if (this.cancelledCalls.has(session.id)) {
        await callSignalingService.updateCallStatus(session.id, 'ended', {
          endedReason: 'canceled',
          endedAt: Date.now()
        });
      }
      await this.endCall(session.id, false);
      throw error;
    }
  }

  async acceptIncomingCall(
    session: CallSession,
    callbacks: WebRtcCallCallbacks
  ): Promise<{ localStream: MediaStream; remoteStream: MediaStream }> {
    if (!session.offer) throw new Error('This call has no WebRTC offer. Ask the caller to try again.');
    this.cancelledCalls.delete(session.id);
    const peer = await this.createPeer(session.id, session.callType, 'callee', callbacks);
    try {
      this.listenForRemoteCandidates(session.id, peer);
      await this.setRemoteDescription(peer, session.offer);
      this.assertCallIsActive(session.id);
      const answer = await peer.peerConnection.createAnswer();
      this.assertCallIsActive(session.id);
      await peer.peerConnection.setLocalDescription(answer);
      this.assertCallIsActive(session.id);

      await callSignalingService.acceptCallWithAnswer(session.id, {
        type: 'answer',
        sdp: answer.sdp || ''
      });
      this.assertCallIsActive(session.id);
      this.markLocalCandidatesReady(session.id, peer);
      this.listenForCallUpdates(session.id, peer);
      return { localStream: peer.localStream, remoteStream: peer.remoteStream };
    } catch (error) {
      if (this.cancelledCalls.has(session.id)) {
        await callSignalingService.updateCallStatus(session.id, 'ended', {
          endedReason: 'canceled',
          endedAt: Date.now()
        });
      }
      await this.endCall(session.id, false);
      throw error;
    }
  }

  private listenForCallUpdates(callId: string, peer: ActivePeer): void {
    peer.unsubscribeCall = onSnapshot(
      doc(db, 'calls', callId),
      (snapshot) => {
        const data = snapshot.data() as Partial<CallSession> | undefined;
        if (!data) return;

        if (peer.role === 'caller' && data.answer && !peer.peerConnection.remoteDescription) {
          void this.setRemoteDescription(peer, data.answer).catch((error) => {
            console.warn('[WebRTC] Could not apply call answer:', error);
          });
        }

        const renegotiation = data.renegotiation;
        if (!renegotiation) return;

        if (
          renegotiation.by !== peer.role
          && renegotiation.offer
          && !renegotiation.answer
          && renegotiation.id !== peer.lastRenegotiationOfferId
        ) {
          peer.lastRenegotiationOfferId = renegotiation.id;
          void this.handleRenegotiationOffer(callId, peer, renegotiation).catch((error) => {
            console.warn('[WebRTC] Could not handle renegotiation offer:', error);
          });
        } else if (
          renegotiation.by === peer.role
          && renegotiation.answer
          && renegotiation.id !== peer.lastRenegotiationAnswerId
        ) {
          peer.lastRenegotiationAnswerId = renegotiation.id;
          void peer.peerConnection.setRemoteDescription(renegotiation.answer).catch((error) => {
            console.warn('[WebRTC] Could not apply renegotiation answer:', error);
          });
        }
      },
      (error) => console.warn('[WebRTC] Call signaling listener failed:', error)
    );
  }

  private async handleRenegotiationOffer(
    callId: string,
    peer: ActivePeer,
    renegotiation: CallRenegotiation
  ): Promise<void> {
    const pc = peer.peerConnection;
    if (pc.signalingState !== 'stable') {
      if (peer.role === 'caller') return;
      await pc.setLocalDescription({ type: 'rollback' });
    }
    await pc.setRemoteDescription(renegotiation.offer);
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await updateDoc(doc(db, 'calls', callId), {
      'renegotiation.answer': {
        type: 'answer',
        sdp: answer.sdp || ''
      }
    });
  }

  async renegotiate(callId: string, options?: { iceRestart?: boolean }): Promise<void> {
    const peer = this.peers.get(callId);
    if (!peer || !peer.peerConnection.remoteDescription) return;
    const pc = peer.peerConnection;
    if (pc.signalingState !== 'stable') return;

    if (options?.iceRestart) {
      const now = Date.now();
      if (now - peer.lastIceRestartAt < 3000) return;
      peer.lastIceRestartAt = now;
      if (typeof pc.restartIce === 'function') {
        pc.restartIce();
      }
    }

    const offer = await pc.createOffer(options?.iceRestart ? { iceRestart: true } : undefined);
    await pc.setLocalDescription(offer);
    const id = `${peer.role}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await updateDoc(doc(db, 'calls', callId), {
      renegotiation: {
        id,
        by: peer.role,
        offer: {
          type: 'offer',
          sdp: offer.sdp || ''
        }
      }
    });
  }

  async replaceVideoTrack(callId: string, track: MediaStreamTrack | null): Promise<void> {
    const peer = this.peers.get(callId);
    if (!peer) throw new Error('The call is no longer active.');

    const sender = peer.videoSender
      || peer.peerConnection.getTransceivers().find(
        (transceiver) => transceiver.sender.track?.kind === 'video' || transceiver.receiver.track?.kind === 'video'
      )?.sender
      || null;

    if (sender) {
      peer.videoSender = sender;
      await sender.replaceTrack(track);
      return;
    }

    if (!track) return;

    peer.videoSender = peer.peerConnection.addTrack(track, peer.localStream);
    await this.renegotiate(callId);
  }

  async endCall(callId: string, cancelSetup = true): Promise<void> {
    if (cancelSetup) this.cancelledCalls.add(callId);
    const peer = this.peers.get(callId);
    if (!peer) return;
    this.peers.delete(callId);
    if (peer.iceRestartTimer !== null) {
      window.clearTimeout(peer.iceRestartTimer);
      peer.iceRestartTimer = null;
    }
    peer.unsubscribeCandidates?.();
    peer.unsubscribeCall?.();
    peer.peerConnection.ontrack = null;
    peer.peerConnection.onicecandidate = null;
    peer.peerConnection.oniceconnectionstatechange = null;
    peer.peerConnection.onconnectionstatechange = null;
    peer.peerConnection.close();
    peer.localStream.getTracks().forEach((track) => track.stop());
    peer.remoteStream.getTracks().forEach((track) => track.stop());
    this.detachNetworkListeners();
    try {
      const candidates = await getDocs(collection(db, candidateCollection(callId, peer.role)));
      if (!candidates.empty) {
        const batch = writeBatch(db);
        candidates.docs.forEach((candidate) => batch.delete(candidate.ref));
        await batch.commit();
      }
    } catch (error) {
      console.warn('[WebRTC] Could not clean up local ICE candidates:', error);
    }
  }
}

export const webRtcCallService = new WebRtcCallService();
