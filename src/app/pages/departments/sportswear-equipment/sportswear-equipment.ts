
import { ChangeDetectorRef, Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { UserAuthService } from '../../../auth/user-auth.service';

interface Category {
  id: number;
  name: string;
  description: string;
  isActive?: boolean;
}

interface ApiProduct {
  id: number;
  name: string;
  description: string;
  imageUrl?: string | null;
  imagePath?: string | null;
  categoryId?: number | string | null;
  categoryName?: string | null;
  category?: { id?: number | string | null; name?: string | null } | null;
  isAvailable?: boolean;
  isPublished?: boolean;
}

interface SampleProduct {
  id: number;
  name: string;
  description: string;
  image: string;
}

interface SelectedProduct {
  item: SampleProduct;
  quantity: number;
}

interface PurchaseRequest {
  customerName: string;
  email: string;
  phone: string;
  organization: string;
  productId: number;
  quantity: number;
  preferredSize: string;
  additionalRequirements: string;
}

@Component({
  selector: 'app-sportswear-equipment',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './sportswear-equipment.html',
  styleUrl: './sportswear-equipment.css'
})
export class SportswearEquipment implements OnInit, OnDestroy {

  private readonly http = inject(HttpClient);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly userAuth = inject(UserAuthService);

  private readonly apiUrl = 'http://localhost:5088/api';
  private readonly serverUrl = 'http://localhost:5088';

  readonly selectedProduct = signal('');

  readonly selectedItems = signal<SelectedProduct[]>([]);
  readonly submitted = signal(false);
  readonly showEnquiryModal = signal(false);
  readonly currentStep = signal(1);

  readonly isLoadingProducts = signal(false);
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal('');
  customerName = '';
  customerEmail = '';
  emailConfirmed = false;
  private confirmedEmail = '';

  readonly products: Record<string, SampleProduct[]> = {};

  categories: Category[] = [];
  private catalogRefreshTimer: ReturnType<typeof setInterval> | undefined;
  private catalogRequestInFlight = false;
  private catalogRefreshPending = false;
  private catalogEventSource: EventSource | undefined;

  ngOnInit(): void {
    this.loadProducts();
    this.connectCatalogEvents();
    this.catalogRefreshTimer = setInterval(() => this.loadProducts(true), 3000);
  }

  ngOnDestroy(): void {
    if (this.catalogRefreshTimer) {
      clearInterval(this.catalogRefreshTimer);
      this.catalogRefreshTimer = undefined;
    }
    this.catalogEventSource?.close();
    this.catalogEventSource = undefined;
  }

  private connectCatalogEvents(): void {
    this.catalogEventSource = new EventSource(`${this.apiUrl}/catalog/updates`);
    this.catalogEventSource.addEventListener('catalog-changed', () => {
      // Queue the refresh if the initial catalog request is still running.
      // This prevents a save event from being lost during page startup.
      if (this.catalogRequestInFlight) {
        this.catalogRefreshPending = true;
        return;
      }
      this.loadProducts(true);
    });
  }

  // Load categories and products from the backend
  loadProducts(silent = false): void {
    if (this.catalogRequestInFlight) return;
    this.catalogRequestInFlight = true;

    if (!silent) {
      this.isLoadingProducts.set(true);
      this.errorMessage.set('');
    }

    forkJoin({
      categories: this.http.get<Category[]>(
        `${this.apiUrl}/categories`,
        { params: { _t: Date.now().toString() } }
      ),
      products: this.http.get<ApiProduct[]>(
        `${this.apiUrl}/products`,
        { params: { _t: Date.now().toString() } }
      )
    }).subscribe({
      next: (result) => {
        this.catalogRequestInFlight = false;
        this.errorMessage.set('');
        this.categories = result.categories.filter(category => category.isActive !== false);

        const nextProducts: Record<string, SampleProduct[]> = {};
        this.categories.forEach(category => {
          nextProducts[category.name] = [];
        });

        // Match products to their categories
        result.products.forEach(product => {
          const productCategoryId = product.categoryId ?? product.category?.id;
          const productCategoryName = product.categoryName ?? product.category?.name;
          const category = this.categories.find(
            item =>
              (productCategoryId !== undefined &&
                productCategoryId !== null &&
                Number(item.id) === Number(productCategoryId)) ||
              (!!productCategoryName &&
                item.name.trim().toLowerCase() === productCategoryName.trim().toLowerCase())
          );

          if (
            product.isAvailable !== false &&
            product.isPublished !== false &&
            category &&
            category.isActive !== false &&
            nextProducts[category.name]
          ) {
            nextProducts[category.name].push({
              id: product.id,
              name: product.name,
              description: product.description,
              image: this.productImageUrl(product.imageUrl || product.imagePath || '')
            });
          }
        });

        // Clear existing product lists and populate matched products
        Object.keys(this.products).forEach(category => delete this.products[category]);
        this.categories.forEach(category => {
          this.products[category.name] = nextProducts[category.name];
        });

        this.isLoadingProducts.set(false);
        this.cdr.markForCheck();

        if (this.catalogRefreshPending) {
          this.catalogRefreshPending = false;
          queueMicrotask(() => this.loadProducts(true));
        }

      },

      error: (error) => {
        this.catalogRequestInFlight = false;
        console.error('Could not load products:', error);

        if (!silent || this.categories.length === 0) {
          this.errorMessage.set(
            'Unable to load products. Please check that the backend is running.'
          );
        }

        this.isLoadingProducts.set(false);
        this.cdr.markForCheck();
        if (this.catalogRefreshPending) {
          this.catalogRefreshPending = false;
          queueMicrotask(() => this.loadProducts(true));
        }
      }
    });
  }

  private productImageUrl(imageUrl: string): string {
    if (!imageUrl) return '';
    if (/^https?:\/\//i.test(imageUrl)) {
      return imageUrl;
    }

    const separator = imageUrl.includes('?') ? '&' : '?';
    return `${this.serverUrl}${imageUrl.startsWith('/') ? '' : '/'}${imageUrl}${separator}v=${Date.now()}`;
  }

  hideBrokenPreview(event: Event): void {
    (event.target as HTMLImageElement).style.display = 'none';
  }

  categoryPreviewImage(categoryName: string): string {
    return this.products[categoryName]?.find(product => Boolean(product.image))?.image || '';
  }

  // Open the product selection modal
  startEnquiry(category: string): void {
    if (!this.userAuth.requireSignIn('/departments/sportswear-equipment')) return;
    this.selectedProduct.set(category);
    this.selectedItems.set([]);
    this.currentStep.set(1);
    this.submitted.set(false);
    this.errorMessage.set('');
    this.customerName = this.userAuth.currentName();
    this.customerEmail = this.userAuth.currentEmail();
    this.emailConfirmed = false;
    this.confirmedEmail = '';
    this.showEnquiryModal.set(true);

    if (this.isLoadingProducts()) {
      return;
    }

    if (!this.products[category]?.length) {
      this.errorMessage.set(
        'No products are currently available in this category.'
      );
    }
  }

  // Select or deselect a product
  toggleItem(item: SampleProduct): void {
    this.selectedItems.update(items => {
      const alreadySelected = items.some(
        selected => selected.item.id === item.id
      );

      if (alreadySelected) {
        return items.filter(
          selected => selected.item.id !== item.id
        );
      }

      return [
        ...items,
        {
          item,
          quantity: 1
        }
      ];
    });

    this.errorMessage.set('');
  }

  // Check whether a product is selected
  isItemSelected(productId: number): boolean {
    return this.selectedItems().some(
      selected => selected.item.id === productId
    );
  }

  // Update an individual product quantity
  updateQuantity(productId: number, value: string | number): void {
    const quantity = Math.max(
      1,
      Math.min(10000, Number(value) || 1)
    );

    this.selectedItems.update(items =>
      items.map(selected =>
        selected.item.id === productId
          ? { ...selected, quantity }
          : selected
      )
    );
  }

  // Move to the customer enquiry form
  continueToEnquiry(): void {
    if (this.selectedItems().length === 0) {
      alert('Please select at least one product first.');
      return;
    }

    this.currentStep.set(2);
    this.errorMessage.set('');
  }

  // Return to product selection
  goBackToProducts(): void {
    this.currentStep.set(1);
    this.errorMessage.set('');
  }

  // Close the modal
  closeEnquiry(): void {
    this.showEnquiryModal.set(false);
    this.selectedProduct.set('');
    this.selectedItems.set([]);
    this.currentStep.set(1);
    this.submitted.set(false);
    this.errorMessage.set('');
    this.isSubmitting.set(false);
    this.emailConfirmed = false;
    this.confirmedEmail = '';
  }

  // Submit one purchase request for each selected product
  onEmailChanged(email: string): void {
    if (email.trim().toLowerCase() !== this.confirmedEmail) {
      this.emailConfirmed = false;
    }
  }

  confirmEmail(): void {
    this.confirmedEmail = this.emailConfirmed
      ? this.customerEmail.trim().toLowerCase()
      : '';
  }

  submitEnquiry(form: NgForm): void {
    if (!this.userAuth.requireSignIn('/departments/sportswear-equipment')) return;
    const selected = this.selectedItems();

    if (form.invalid || selected.length === 0) {
      form.control.markAllAsTouched();
      alert(
        'Please complete all required fields and select at least one product.'
      );
      return;
    }

    if (!this.emailConfirmed || this.confirmedEmail !== form.value.email.trim().toLowerCase()) {
      this.errorMessage.set('Please confirm that this is your email address.');
      return;
    }

    this.userAuth.updateCurrentEmail(form.value.email);

    const submissions = selected.map(product => {
      const request: PurchaseRequest = {
        customerName: this.userAuth.currentName() || form.value.fullName,
        email: form.value.email.trim(),
        phone: form.value.phone,
        organization: form.value.organisation || '',
        productId: product.item.id,
        quantity: product.quantity,
        preferredSize: form.value.size || '',
        additionalRequirements: form.value.message || ''
      };

      return this.http.post<{ id: number; status: string; createdAtUtc: string }>(
        `${this.apiUrl}/purchaserequests`,
        request
      );
    });

    this.isSubmitting.set(true);
    this.errorMessage.set('');

    forkJoin(submissions).subscribe({
      next: (responses) => {
        console.log('Purchase requests saved:', responses);
        responses.forEach((response, index) => this.userAuth.rememberTracking({
          id: response.id,
          type: 'Order',
          title: selected[index]?.item.name || 'Sportswear order',
          status: response.status,
          createdAt: response.createdAtUtc,
          quantity: selected[index]?.quantity
        }));

        this.isSubmitting.set(false);
        this.submitted.set(true);
      },

      error: (error) => {
        console.error('Purchase request submission failed:', error);

        this.isSubmitting.set(false);

        this.errorMessage.set(
          'Some requests may not have been submitted. Please check with the team before trying again.'
        );
      }
    });
  }
}
