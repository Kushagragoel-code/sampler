import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/inter';
import './styles/base.css';
import './styles/components.css';
import './styles/views.css';
import { mount } from './shell';
import { initAccount } from './account';

const root = document.getElementById('app');
if (!root) throw new Error('Missing #app');
mount(root);
void initAccount();
