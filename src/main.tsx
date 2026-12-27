import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { initI18n } from './i18n';
import { watchLayout } from './render/device';
import { loadSprites } from './render/spriteLoader';
import './styles/tokens.css';
import './styles/base.css';
import './styles/ui.css';
import './styles/ceramic.css';

watchLayout();
initI18n();
void loadSprites();
// chặn pinch-zoom cả trang trên iOS Safari (canvas tự xử lý zoom)
document.addEventListener('gesturestart', (e) => e.preventDefault());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
