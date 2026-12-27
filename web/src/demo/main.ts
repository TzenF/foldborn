import { bootstrapApplication } from '@angular/platform-browser';
import { DemoApp } from './demo-app';
import { demoConfig } from './demo.config';

// The online demo: the pages of Foldborn, with a browser in place of the server. Nothing of it is in the real build.
bootstrapApplication(DemoApp, demoConfig).catch((error) => console.error(error));
