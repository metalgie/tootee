// The starting point: puts the App component on the page.
import { mount } from 'svelte';
import './page.css';
import App from './App.svelte';
import { APP_NAME } from './app-info';

const target = document.getElementById('app');
if (!target) throw new Error('index.html is missing the #app element');

document.title = APP_NAME;
export default mount(App, { target });
