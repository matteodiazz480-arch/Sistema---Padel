import { BrowserRouter } from 'react-router-dom';
import { SettingsProvider } from './contexts/SettingsContext';
import { BookingProvider } from './contexts/BookingContext';
import { SoundProvider } from './contexts/SoundContext';
import { FinanzasProvider } from './contexts/FinanzasContext';
import { ToastProvider } from './components/ui/Toast';
import AppRouter from './routes/AppRouter';

export default function App() {
  return (
    <BrowserRouter>
      <SettingsProvider>
        <BookingProvider>
          <FinanzasProvider>
            <SoundProvider>
              <ToastProvider>
                <AppRouter />
              </ToastProvider>
            </SoundProvider>
          </FinanzasProvider>
        </BookingProvider>
      </SettingsProvider>
    </BrowserRouter>
  );
}
