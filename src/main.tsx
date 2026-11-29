import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { cssVars } from './theme/tokens';
import './index.css';

const style = document.createElement('style');
style.id = 'tokens'; style.textContent = cssVars();
document.head.prepend(style);
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
