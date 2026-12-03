import { createRoot } from 'react-dom/client';
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import { App } from './ui/App';
import './ui/styles.css';
import './ui/toy.css';

/**
 * 3.6: Kargo Jam ayrı modu kaldırıldı; oyun yeniden doğrudan şehir/lojistik oyunuyla açılır.
 * 3.5'te cihazda kalmış `cd.mode` ve `cd.jam.v1` anahtarları okunmaz ve silinmez (oyuncu verisine dokunulmaz).
 * Grafik (WebGL) yoksa App'in açılış akışı sınıflandırılmış hata kartını gösterir.
 */
createRoot(document.getElementById('root')!).render(<App />);

import './ui/coast.css';
