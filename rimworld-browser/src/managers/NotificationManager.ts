/**
 * Notification types
 */
export enum NotificationType {
  Info = 'info',
  Warning = 'warning',
  Danger = 'danger',
  Success = 'success',
}

export interface Notification {
  id: string;
  type: NotificationType;
  message: string;
  timestamp: number;
  duration: number; // ms to display (-1 = until dismissed)
}

/**
 * NotificationManager: Manages game event notifications/alerts
 */
export class NotificationManager {
  private notifications: Notification[] = [];
  private nextId: number = 0;
  private maxNotifications: number = 8;

  /**
   * Add a notification
   */
  add(type: NotificationType, message: string, duration: number = 5000): void {
    const notification: Notification = {
      id: `notif_${this.nextId++}`,
      type,
      message,
      timestamp: Date.now(),
      duration,
    };

    this.notifications.push(notification);

    // Trim old notifications
    if (this.notifications.length > this.maxNotifications) {
      this.notifications.shift();
    }
  }

  /**
   * Get active notifications (remove expired)
   */
  getActive(): Notification[] {
    const now = Date.now();
    this.notifications = this.notifications.filter(n => {
      if (n.duration === -1) return true;
      return now - n.timestamp < n.duration;
    });
    return [...this.notifications];
  }

  /**
   * Dismiss a specific notification
   */
  dismiss(id: string): void {
    this.notifications = this.notifications.filter(n => n.id !== id);
  }

  /**
   * Clear all notifications
   */
  clear(): void {
    this.notifications = [];
  }

  /**
   * Shorthand helpers
   */
  info(message: string): void { this.add(NotificationType.Info, message); }
  warn(message: string): void { this.add(NotificationType.Warning, message, 8000); }
  danger(message: string): void { this.add(NotificationType.Danger, message, 10000); }
  success(message: string): void { this.add(NotificationType.Success, message, 4000); }
}

export const notifications = new NotificationManager();
