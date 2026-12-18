import {createRoot} from 'react-dom/client';
import Home from '../app/page';
import {startOfflinePlatform} from '../app/offline-platform';
import '../app/offline.css';
import '../app/globals.css';
import '../app/interface.css';
startOfflinePlatform();
createRoot(document.getElementById('root')!).render(<Home/>);
