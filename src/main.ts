import './styles/main.css';
import { createApp } from './app/App';

const app = createApp();
void app.boot();

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    app.dispose();
  });
}
