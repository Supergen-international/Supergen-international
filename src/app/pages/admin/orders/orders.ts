import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';

interface PurchaseOrder {
  id: number;
  customerName: string;
  email: string;
  phone: string;
  organization: string;
  productName: string;
  quantity: number;
  preferredSize: string;
  additionalRequirements: string;
  status: string;
  createdAtUtc: string;
}

@Component({
  selector: 'app-admin-orders',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './orders.html',
  styleUrl: './orders.css'
})
export class AdminOrders implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly cdr = inject(ChangeDetectorRef);
  private eventSource?: EventSource;
  private timer?: ReturnType<typeof setInterval>;

  orders: PurchaseOrder[] = [];
  loading = true;
  error = '';
  editingId: number | null = null;
  savingId: number | null = null;

  ngOnInit(): void {
    this.loadOrders();
    this.eventSource = new EventSource('http://localhost:5088/api/catalog/updates');
    this.eventSource.addEventListener('order-changed', () => this.loadOrders(true));
    this.timer = setInterval(() => this.loadOrders(true), 15000);
  }

  ngOnDestroy(): void {
    this.eventSource?.close();
    if (this.timer) clearInterval(this.timer);
  }

  loadOrders(silent = false): void {
    if (!silent) this.loading = true;
    this.http.get<PurchaseOrder[]>('http://localhost:5088/api/purchaserequests', {
      params: { _t: Date.now().toString() }
    }).subscribe({
      next: orders => {
        this.orders = orders;
        this.loading = false;
        this.error = '';
        this.cdr.markForCheck();
      },
      error: error => {
        console.error('Orders could not be loaded:', error);
        this.loading = false;
        this.error = 'Orders are temporarily unavailable.';
        this.cdr.markForCheck();
      }
    });
  }

  startEdit(order: PurchaseOrder): void {
    this.editingId = order.id;
  }

  cancelEdit(): void {
    this.editingId = null;
  }

  save(order: PurchaseOrder): void {
    this.savingId = order.id;
    this.http.patch<PurchaseOrder>(`http://localhost:5088/api/purchaserequests/${order.id}`, {
      status: order.status,
      organization: order.organization || '',
      quantity: Number(order.quantity) || 1,
      preferredSize: order.preferredSize || '',
      additionalRequirements: order.additionalRequirements || ''
    }).subscribe({
      next: updated => {
        const index = this.orders.findIndex(item => item.id === updated.id);
        if (index >= 0) this.orders[index] = updated;
        this.editingId = null;
        this.savingId = null;
        this.cdr.markForCheck();
      },
      error: error => {
        console.error('Order update failed:', error);
        this.error = 'The order could not be updated.';
        const serverMessage = typeof error?.error === 'string'
          ? error.error
          : error?.error?.detail || error?.error?.title || error?.message;
        if (serverMessage) this.error = `Order update failed: ${serverMessage}`;
        order.status = order.status || 'Pending';
        this.savingId = null;
        this.cdr.markForCheck();
      }
    });
  }
}
