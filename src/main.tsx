import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {getSharedDreamSoundscape} from './engine/audio';
import {LETTER_CONFIG} from './letter';
import './index.css';

// Start audio initialization as early as possible (before React render & canvas build)
getSharedDreamSoundscape(
  LETTER_CONFIG.musicSrc,
  LETTER_CONFIG.studioMusicPlaylist,
).init();

createRoot(document.getElementById('root')!).render(<App />);
