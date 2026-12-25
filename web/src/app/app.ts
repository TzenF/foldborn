import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** The shell of the application: every page draws its own header. */
@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {}
