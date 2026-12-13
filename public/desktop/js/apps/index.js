// The app registry. Order here is the launcher order; `pinned` apps sit on the rail.
import mail from './mail.js';
import files from './files.js';
import writer from './writer.js';
import notes from './notes.js';
import calculator from './calculator.js';
import minesweeper from './minesweeper.js';
import calendar from './calendar.js';
import browser from './browser.js';
import settings from './settings.js';
import solitaire from './solitaire.js';
import photos from './photos.js';
import weather from './weather.js';
import clock from './clock.js';
import music from './music.js';

export const APPS = [mail, browser, files, photos, music, notes, calendar, writer, calculator, weather, clock, minesweeper, solitaire, settings];
