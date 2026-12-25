import { provideHttpClient, withFetch } from '@angular/common/http';
import { provideBrowserGlobalErrorListeners } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { Guest } from './app/features/table/guest';

// The page of the players, built apart from the rest: no other page of Foldborn is inside.
bootstrapApplication(Guest, {
  providers: [provideBrowserGlobalErrorListeners(), provideHttpClient(withFetch())],
}).catch((error) => console.error(error));
