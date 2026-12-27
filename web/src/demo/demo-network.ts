import {
  HttpBackend,
  HttpErrorResponse,
  type HttpEvent,
  type HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Method } from '@demo/backend';
import { type Observable, from } from 'rxjs';
import { DemoStore } from './demo-store';

/** Takes the place of the network: whatever a page asks, the browser answers by itself. */
@Injectable()
export class DemoNetwork implements HttpBackend {
  private readonly store = inject(DemoStore);

  /** Answers a request of the pages. */
  handle(request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
    return from(this.answer(request));
  }

  /** Hands the request to the demo, then dresses its answer like one of the server. */
  private async answer(request: HttpRequest<unknown>): Promise<HttpEvent<unknown>> {
    const { method, urlWithParams: url } = request;
    const { status, body } = await this.store.call(method as Method, url, await sent(request.body));
    if (status >= 400) throw new HttpErrorResponse({ status, error: body, url });
    return new HttpResponse({ status, body, url });
  }
}

/** Gives a body as it would arrive: a file in one piece, or something that shares nothing with the page. */
async function sent(body: unknown): Promise<unknown> {
  if (body instanceof Blob) return new Uint8Array(await body.arrayBuffer());
  return body === null ? null : JSON.parse(JSON.stringify(body));
}
