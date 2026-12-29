import { createRoot } from 'react-dom/client';
import Example from '../../site/examples/ContentTransition';
import '@fantasy194/morphic/styles.css';

document.body.innerHTML = '<main style="max-width: 400px; padding: 12px"></main>';
const locale = new URLSearchParams(location.search).get('locale') ?? 'en';
createRoot(document.querySelector('main')!).render(<Example locale={locale} />);
