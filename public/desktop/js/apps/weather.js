// Weather: Ardell's 7-day forecast (same numbers as the weather page in Browser).
import { h, forecastDays } from '../util.js';

const ICON = { Sunny: '☀️', 'Partly cloudy': '⛅', Cloudy: '☁️', Rain: '🌧️', Showers: '🌦️', Clear: '🌙', Snow: '🌨️' };

export default {
  id: 'weather', title: 'Weather', icon: '⛅', width: 560, height: 420,
  open({ win }) {
    const days = forecastDays();
    const t = days[0];
    const hour = new Date().getHours();
    const now = Math.round(t.lo + (t.hi - t.lo) * Math.max(0, Math.sin(((hour - 6) / 24) * Math.PI * 2 - 0.2)));
    win.body.append(h('div', { class: 'wx' },
      h('div', { class: 'wx-now' }, h('span', { class: 'wx-big', 'aria-hidden': 'true', text: ICON[t.kind] || '☁️' }),
        h('div', {}, h('div', { class: 'wx-temp', text: `${now}°` }), h('div', { text: `${t.kind} · Ardell` }), h('div', { class: 'muted', text: `High ${t.hi}° · Low ${t.lo}° · Wind ${t.wind} mph · ${t.rain}% chance of precipitation` }))),
      h('ul', { class: 'wx-days' }, days.map((d, i) => h('li', {}, h('strong', { text: i ? d.day.toLocaleDateString([], { weekday: 'short' }) : 'Today' }),
        h('span', { class: 'wx-ico', 'aria-hidden': 'true', text: ICON[d.kind] || '☁️' }), h('span', { class: 'sr', text: d.kind }), h('span', { text: `${d.hi}°` }), h('span', { class: 'muted', text: `${d.lo}°` })))),
      h('p', { class: 'muted wx-src', text: 'Kessler County Weather Service · updated this morning' })));
  },
};
