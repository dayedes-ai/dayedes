import { Toaster } from 'react-hot-toast';

/** Brand-styled react-hot-toast host. Mounted once in App. */
export default function Toast() {
  return (
    <Toaster
      position="bottom-center"
      gutter={10}
      containerStyle={{ bottom: 24 }}
      toastOptions={{
        duration: 3600,
        className: 'dyd-toast',
        success: { iconTheme: { primary: 'var(--color-success)', secondary: 'var(--dyd-white)' } },
        error: { duration: 5000, iconTheme: { primary: 'var(--color-danger)', secondary: 'var(--dyd-white)' } },
      }}
    />
  );
}
