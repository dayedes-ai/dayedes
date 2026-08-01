import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import './styles/global.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        const status = error?.status ?? 0;
        if (status >= 400 && status < 500) return false;
        return failureCount < 2;
      },
      staleTime: 30 * 1000,
    },
    mutations: { retry: false },
  },
});

/**
 * Demo mode. The only place in the app that reads the flag.
 *
 * `import.meta.env.VITE_DEMO` is replaced at build time, so in a normal build
 * this collapses to a false branch and Rollup drops both the branch and the
 * dynamic imports — no fixture ever reaches `dist/`. The banner is always
 * mounted; without demo mode it is a component that returns `null`.
 */
async function bootstrap() {
  let DemoBanner = () => null;

  if (import.meta.env.VITE_DEMO === 'true') {
    const [demo, banner] = await Promise.all([
      import('./lib/demo'),
      import('./lib/demo/DemoBanner'),
    ]);
    await demo.installDemo();
    DemoBanner = banner.default;
  }

  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <DemoBanner />
          <App />
        </BrowserRouter>
      </QueryClientProvider>
    </StrictMode>,
  );
}

bootstrap();
