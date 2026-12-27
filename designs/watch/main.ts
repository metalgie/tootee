import { mount } from 'svelte';
import '../shared/base.css';
import '../shared/page.css';
import './look.css';
import Page from '../shared/Page.svelte';
import { look } from './look';

const target = document.getElementById('app');
if (!target) throw new Error('The page has no place for the calculator');
// The letters must be there before the first picture is drawn with them.
void Promise.all([...document.fonts].map((font) => font.load())).finally(() =>
  mount(Page, { target, props: { name: 'watch', look } }),
);
