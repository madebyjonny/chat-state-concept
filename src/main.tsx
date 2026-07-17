import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

async function bootstrap() {
  // Mock server: intercepts fetch('/api/chat') and responds with a real
  // AI-SDK-shaped UI message stream (see src/mocks/handlers.ts). This is
  // what stands in for the real backend in this proof of concept.
  const { worker } = await import('./mocks/browser');
  await worker.start({
    onUnhandledRequest: 'bypass',
    quiet: true,
  });

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

bootstrap();
