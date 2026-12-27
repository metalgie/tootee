// Puts this design on its page.
import { mount } from 'svelte';
import '../shared/base.css';
import './look.css';
import App from './App.svelte';

const target = document.getElementById('app');
if (!target) throw new Error('The page has no place for the calculator');
// The letters must be there before anything is measured with them.
void Promise.all([...document.fonts].map((font) => font.load())).finally(() =>
  mount(App, { target }),
);
