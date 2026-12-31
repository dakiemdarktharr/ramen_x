// Loaded with --import by the tests: the real command runs, but its browser only says that it was asked for and refuses to open a page.
import { chromium } from 'playwright-core'
chromium.launch = async () => { console.log('BROWSER LAUNCHED'); return { newContext: async () => { throw new Error('the fake browser opens no pages') }, close: async () => { console.log('BROWSER CLOSED') } } }
