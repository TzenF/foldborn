import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ShownHere } from './features/handouts/shown-here';

/** The shell of the application: every page draws its own header, and what is shown to the players covers them all. */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ShownHere],
  template: '<router-outlet /><app-shown-here />',
})
export class App {}
