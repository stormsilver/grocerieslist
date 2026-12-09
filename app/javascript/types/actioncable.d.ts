declare module '@rails/actioncable' {
  export interface Subscription {
    unsubscribe(): void;
  }

  export interface SubscriptionCallbacks<TMessage = unknown> {
    connected?: () => void;
    disconnected?: () => void;
    rejected?: () => void;
    received?: (data: TMessage) => void;
  }

  export interface Subscriptions {
    create<TMessage = unknown>(
      channel: string | Record<string, unknown>,
      callbacks?: SubscriptionCallbacks<TMessage>
    ): Subscription;
  }

  export interface Consumer {
    subscriptions: Subscriptions;
    disconnect(): void;
  }

  export function createConsumer(url?: string): Consumer;
}
