/**
 * Stdio and Stream Transport for JSON-RPC messages (AG-2).
 *
 * Implements newline-delimited JSON transport over readable/writable streams
 * (process.stdin / process.stdout or duplex sockets).
 */

import { Readable, Writable } from 'node:stream';
import * as readline from 'node:readline';
import { EventEmitter } from 'eventemitter3';
import { JsonRpcMessage, JsonRpcRequest, JsonRpcResponse, JsonRpcNotification } from './messages.js';

export interface TransportEvents {
  message: (msg: JsonRpcMessage) => void;
  request: (req: JsonRpcRequest) => void;
  response: (res: JsonRpcResponse) => void;
  notification: (notif: JsonRpcNotification) => void;
  error: (err: Error) => void;
  close: () => void;
}

export class StdioTransport extends EventEmitter<TransportEvents> {
  private input: Readable;
  private output: Writable;
  private rl: readline.Interface | null = null;
  private closed = false;

  constructor(input: Readable = process.stdin, output: Writable = process.stdout) {
    super();
    this.input = input;
    this.output = output;
  }

  /**
   * Start listening for incoming JSON-RPC lines
   */
  start(): void {
    if (this.rl || this.closed) return;

    this.rl = readline.createInterface({
      input: this.input,
      terminal: false,
    });

    this.rl.on('line', (line: string) => {
      const trimmed = line.trim();
      if (!trimmed) return;

      try {
        const parsed = JSON.parse(trimmed) as JsonRpcMessage;
        this.emit('message', parsed);

        if ('method' in parsed && 'id' in parsed) {
          this.emit('request', parsed as JsonRpcRequest);
        } else if ('id' in parsed && ('result' in parsed || 'error' in parsed)) {
          this.emit('response', parsed as JsonRpcResponse);
        } else if ('method' in parsed) {
          this.emit('notification', parsed as JsonRpcNotification);
        }
      } catch (err: unknown) {
        this.emit('error', new Error(`Failed to parse incoming JSON-RPC line: ${line}`));
      }
    });

    this.rl.on('close', () => {
      this.closed = true;
      this.emit('close');
    });
  }

  /**
   * Send a JSON-RPC message out as a newline-delimited JSON string
   */
  send(message: JsonRpcMessage): boolean {
    if (this.closed) return false;
    const json = JSON.stringify(message) + '\n';
    return this.output.write(json);
  }

  /**
   * Close transport
   */
  close(): void {
    if (this.closed) return;
    this.closed = true;
    if (this.rl) {
      this.rl.close();
      this.rl = null;
    }
    this.emit('close');
  }
}
