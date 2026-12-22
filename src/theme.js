// Tailwind CDN 读取自定义工具类。即使 CDN 不可用也保留页面其余脚本。
const utilityStyle = document.createElement('style');
utilityStyle.type = 'text/tailwindcss';
utilityStyle.textContent = `
/* 音量控制样式 */
.volume-controls {
  position: absolute;
  bottom: 20px;
  right: 20px;
  display: flex;
  gap: 15px;
  align-items: center;
  z-index: 70;
}

.volume-control {
  display: flex;
  align-items: center;
  gap: 8px;
  color: white;
  position: relative;
  z-index: 70;
}

.volume-slider {
  width: 100px;
  height: 4px;
  background: rgba(255, 255, 255, 0.3);
  border-radius: 2px;
  outline: none;
  appearance: none;
  -webkit-appearance: none;
}

.volume-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: white;
  cursor: pointer;
}

.speed-slider {
  width: ${isMobileVersion ? 120 : 100}px;
  height: 4px;
  background: rgba(255, 255, 255, ${isMobileVersion ? 0.5 : 0.3});
  border-radius: 2px;
  outline: none;
  appearance: none;
  -webkit-appearance: none;
}

.speed-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: ${isMobileVersion ? 'rgba(16, 185, 129, 0.7)' : '#10B981'};
  cursor: pointer;
}

.audio-toggle {
  cursor: pointer;
  transition: all 0.2s ease;
}

.audio-toggle:hover {
  transform: scale(1.1);
}

.audio-toggle.muted {
  opacity: 0.5;
}

.admin-toggle:hover {
  background: rgba(255, 255, 255, 0.2);
  transform: scale(1.1);
}

@layer utilities {
  .text-shadow {
    text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.5);
  }
  .glass {
    background: rgba(255, 255, 255, 0.2);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    border: 1px solid rgba(255, 255, 255, 0.3);
  }
  .btn-3d {
    transform: translateY(-4px);
    box-shadow: 0 4px 0 0 rgba(0, 0, 0, 0.3);
    transition: all 0.1s;
  }
  .btn-3d:active {
    transform: translateY(0);
    box-shadow: 0 0 0 0 rgba(0, 0, 0, 0.3);
  }
}
`;
document.head.appendChild(utilityStyle);
if (window.tailwind) {
  tailwind.config = {
    theme: {
      extend: {
        colors: {
          primary: '#3B82F6',
          secondary: '#10B981',
          accent: '#F59E0B',
          danger: '#EF4444',
          dark: '#1F2937',
          light: '#F3F4F6',
          purple: '#8B5CF6',
          pink: '#EC4899',
          indigo: '#6366F1',
          teal: '#14B8A6',
          rose: '#FB7185',
          amber: '#FCD34D',
          cyan: '#22D3EE',
          orange: '#FB923C'
        },
        fontFamily: {
          sans: ['Inter', 'system-ui', 'sans-serif'],
        },
        animation: {
          'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        }
      }
    }
  }
}
