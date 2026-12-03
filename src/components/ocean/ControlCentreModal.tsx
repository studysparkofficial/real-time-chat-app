import React from 'react';
import { X, Sparkles, Waves, BatteryCharging, Volume2, VolumeX, Sun, Moon } from 'lucide-react';
import {
  ExperienceMode,
  OceanAudioPreferences,
  recommendExperienceMode
} from '../../services/oceanAudio';

interface ControlCentreModalProps {
  isOpen: boolean;
  onClose: () => void;
  experienceMode: ExperienceMode;
  onChangeExperienceMode: (mode: ExperienceMode) => void;
  audioPrefs: OceanAudioPreferences;
  onUpdateAudioPrefs: (next: Partial<OceanAudioPreferences>) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export const ControlCentreModal: React.FC<ControlCentreModalProps> = ({
  isOpen,
  onClose,
  experienceMode,
  onChangeExperienceMode,
  audioPrefs,
  onUpdateAudioPrefs,
  theme,
  onToggleTheme
}) => {
  if (!isOpen) return null;

  const recommended = recommendExperienceMode();

  const modes: Array<{
    id: ExperienceMode;
    title: string;
    desc: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'immersive',
      title: 'Immersive Mode',
      desc: 'Full animated jellyfish, fish schools, deep whale silhouettes, volumetric rays & ripples.',
      icon: <Sparkles size={18} style={{ color: '#71EDDF' }} />
    },
    {
      id: 'balanced',
      title: 'Balanced Mode (Default)',
      desc: 'Lightweight animated ocean currents & glowing jellyfish with minimal GPU usage.',
      icon: <Waves size={18} style={{ color: '#B19CFF' }} />
    },
    {
      id: 'lite',
      title: 'Lite Mode',
      desc: 'Static ocean gradient, zero canvas animations. Best for battery & low-end Android devices.',
      icon: <BatteryCharging size={18} style={{ color: '#FF7597' }} />
    }
  ];

  return (
    <div
      className="modal-overlay as-sheet"
      role="dialog"
      aria-modal="true"
      aria-label="Ocean Control Centre"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-content ocean-glass-modal" style={{ maxWidth: '480px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)' }}>
              Control Centre
            </h2>
            <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
              Tune your underwater atmosphere, performance &amp; audio
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Control Centre"
            className="header-action-btn"
          >
            <X size={20} />
          </button>
        </div>

        {/* Experience Modes */}
        <div style={{ marginBottom: '18px' }}>
          <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '8px' }}>
            Experience Mode
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {modes.map((m) => {
              const active = experienceMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChangeExperienceMode(m.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '12px',
                    padding: '12px 14px',
                    borderRadius: '18px',
                    border: active ? '1px solid rgba(113, 237, 223, 0.55)' : '1px solid var(--border-color)',
                    background: active ? 'rgba(113, 237, 223, 0.12)' : 'var(--bg-input)',
                    textAlign: 'left',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ marginTop: '2px', flexShrink: 0 }}>{m.icon}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>{m.title}</span>
                      {recommended === m.id && (
                        <span style={{ fontSize: '11px', fontWeight: 600, padding: '2px 8px', borderRadius: '9999px', background: 'rgba(113, 237, 223, 0.18)', color: '#71EDDF' }}>
                          Recommended
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '3px', lineHeight: 1.4 }}>
                      {m.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Ambient Ocean Audio */}
        <div
          style={{
            padding: '14px',
            borderRadius: '18px',
            background: 'var(--bg-input)',
            border: '1px solid var(--border-color)',
            marginBottom: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              {audioPrefs.enabled ? <Volume2 size={18} style={{ color: '#71EDDF' }} /> : <VolumeX size={18} style={{ color: 'var(--text-muted)' }} />}
              <div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>Ambient Ocean Audio</div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Gentle underwater currents &amp; bubble SFX</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateAudioPrefs({ enabled: !audioPrefs.enabled })}
              style={{
                minWidth: '64px',
                minHeight: '36px',
                borderRadius: '9999px',
                border: 'none',
                background: audioPrefs.enabled ? 'var(--accent-primary)' : 'var(--bg-tertiary)',
                color: audioPrefs.enabled ? '#020B18' : 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '12.5px',
                cursor: 'pointer'
              }}
            >
              {audioPrefs.enabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {audioPrefs.enabled && (
            <>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                <span>Ocean Current Volume ({Math.round(audioPrefs.ambienceVolume * 100)}%)</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={audioPrefs.ambienceVolume}
                  onChange={(e) => onUpdateAudioPrefs({ ambienceVolume: Number(e.target.value) })}
                  style={{ accentColor: '#71EDDF' }}
                />
              </label>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>Bubble &amp; Ripple Interaction SFX</span>
                <button
                  type="button"
                  onClick={() => onUpdateAudioPrefs({ sfxEnabled: !audioPrefs.sfxEnabled })}
                  style={{
                    padding: '5px 12px',
                    borderRadius: '9999px',
                    border: '1px solid var(--border-color)',
                    background: audioPrefs.sfxEnabled ? 'rgba(113, 237, 223, 0.16)' : 'transparent',
                    color: audioPrefs.sfxEnabled ? '#71EDDF' : 'var(--text-muted)',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  {audioPrefs.sfxEnabled ? 'Enabled' : 'Muted'}
                </button>
              </div>
            </>
          )}
        </div>

        {/* Ocean Lighting Theme */}
        <button
          type="button"
          onClick={onToggleTheme}
          style={{
            width: '100%',
            minHeight: '46px',
            padding: '10px 14px',
            borderRadius: '18px',
            border: '1px solid var(--border-color)',
            background: 'var(--bg-input)',
            color: 'var(--text-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            cursor: 'pointer',
            fontSize: '13.5px',
            fontWeight: 600
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {theme === 'dark' ? <Moon size={18} style={{ color: '#B19CFF' }} /> : <Sun size={18} style={{ color: '#FF7597' }} />}
            <span>Ocean Atmosphere: {theme === 'dark' ? 'Deep Abyss (Dark)' : 'Tropical Lagoon (Light)'}</span>
          </span>
          <span style={{ fontSize: '12px', color: 'var(--accent-primary)' }}>Switch</span>
        </button>
      </div>
    </div>
  );
};
