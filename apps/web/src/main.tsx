import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { startServiceWorker } from '@/lib/service-worker';

createRoot(document.getElementById('root')!).render(<App />);

startServiceWorker();
