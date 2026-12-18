
import { Component, OnInit, OnDestroy, inject,ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { finalize, timeout } from 'rxjs';


interface KitCategory {
  id: number;
  name: string;
  description: string | null;
}

interface Kit {
  id: number;
  name: string;
  description: string;
  price: number;
  stockQuantity: number;
  imagePath: string | null;
  isAvailable: boolean;
  isPublished: boolean;
  categoryId: number;
  categoryName: string;
  createdAt: string;
  updatedAt: string | null;
}

@Component({
  selector: 'app-kits',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './kits.html',
  styleUrl: './kits.css'
})
export class Kits implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);

  private kitUrl = 'http://localhost:5088/api/admin/kits';
  private categoryUrl = 'http://localhost:5088/api/admin/kit-categories';
  private refreshTimer: ReturnType<typeof setInterval> | undefined;
  private catalogEventSource: EventSource | undefined;



  kits: Kit[] = [];
  categories: KitCategory[] = [];
  deletingCategoryIds = new Set<number>();
  showUnavailableKits = false;

  loading = false;
  saving = false;

  errorMessage = '';
  successMessage = '';

  private getError(error: unknown): string {
    if (typeof error === 'object' && error !== null) {
      const httpError = error as {
        status?: number;
        message?: string;
        error?: unknown;
      };

      if (typeof httpError.error === 'string' && httpError.error.trim()) {
        return httpError.error;
      }

      if (typeof httpError.error === 'object' && httpError.error !== null) {
        const body = httpError.error as { message?: string; title?: string };
        if (body.message) return body.message;
        if (body.title) return body.title;
      }

      if (httpError.status === 0) {
        return 'Unable to connect to the server.';
      }

      if (typeof httpError.message === 'string' && httpError.message) {
        return httpError.message;
      }
    }

    return 'An unexpected error occurred.';
  }

  private clearMessages(): void {
    this.errorMessage = '';
    this.successMessage = '';
  }

  showKitForm = false;
  editingKitId: number | null = null;

  kitForm = {
    name: '',
    description: '',
    price: 0,
    stockQuantity: 0,
    categoryId: 0,
    isAvailable: true,
    isPublished: false
  };

  showCategoryForm = false;
  editingCategoryId: number | null = null;

  categoryForm = {
    name: '',
    description: ''
  };

  get publishedCount(): number {
  return this.kits.filter(kit => kit.isPublished).length;
}

  get activeKitCount(): number {
    return this.kits.filter(kit => kit.isAvailable).length;
  }

  get visibleKits(): Kit[] {
    return this.showUnavailableKits
      ? this.kits.filter(kit => !kit.isAvailable)
      : this.kits.filter(kit => kit.isAvailable);
  }

  ngOnInit(): void {
    this.loadData();
    this.connectCatalogEvents();
    this.refreshTimer = setInterval(() => this.loadData(true), 30000);
  }

  ngOnDestroy(): void {
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
      this.refreshTimer = undefined;
    }
    this.catalogEventSource?.close();
    this.catalogEventSource = undefined;
  }

  private connectCatalogEvents(): void {
    this.catalogEventSource = new EventSource('http://localhost:5088/api/catalog/updates');
    this.catalogEventSource.addEventListener('catalog-changed', () => this.loadData(true));
  }

  loadData(silent = false): void {
    this.loadKits(silent);
    this.loadCategories(silent);
  }


private loadKits(silent = false): void {
  if (!silent) {
    this.loading = true;
    this.errorMessage = '';
  }

  this.http.get<Kit[]>(this.kitUrl, {
    withCredentials: true
  }).pipe(
    timeout({ first: 15000 }),
    finalize(() => {
      this.loading = false;
      this.cdr.detectChanges();
    })
  ).subscribe({
    next: kits => {
      this.kits = kits;
      this.cdr.detectChanges();
    },
    error: error => {
      if (!silent) this.errorMessage = this.getError(error);
      this.cdr.detectChanges();
    }
  });
}



private loadCategories(silent = false): void {
  this.http.get<KitCategory[]>(this.categoryUrl, {
    withCredentials: true
  }).pipe(
    timeout({ first: 15000 })
  ).subscribe({
    next: categories => {
      this.categories = categories;
      this.cdr.detectChanges();
    },
    error: error => {
      if (!silent) this.errorMessage = this.getError(error);
      this.cdr.detectChanges();
    }
  });
}


  // KIT MANAGEMENT

  openCreateKit(): void {
    this.editingKitId = null;

    this.kitForm = {
      name: '',
      description: '',
      price: 0,
      stockQuantity: 0,
      categoryId: this.categories[0]?.id ?? 0,
      isAvailable: true,
      isPublished: false
    };

    this.showKitForm = true;
    this.clearMessages();
  }

  editKit(kit: Kit): void {
    this.editingKitId = kit.id;

    this.kitForm = {
      name: kit.name,
      description: kit.description,
      price: kit.price,
      stockQuantity: kit.stockQuantity,
      categoryId: kit.categoryId,
      isAvailable: kit.isAvailable,
      isPublished: kit.isPublished
    };

    this.showKitForm = true;
    this.clearMessages();
  }


saveKit(): void {
  if (
    !this.kitForm.name.trim() ||
    !this.kitForm.description.trim() ||
    !this.kitForm.categoryId ||
    this.kitForm.price <= 0 ||
    this.kitForm.stockQuantity < 0
  ) {
    this.errorMessage = 'Please complete all required fields correctly.';
    return;
  }

  const payload = {
    name: this.kitForm.name.trim(),
    description: this.kitForm.description.trim(),
    price: this.kitForm.price,
    stockQuantity: this.kitForm.stockQuantity,
    categoryId: Number(this.kitForm.categoryId),
    isAvailable: this.kitForm.isAvailable,
    isPublished: this.kitForm.isPublished
  };

  const editingKitId = this.editingKitId;

  this.saving = true;
  this.clearMessages();

  const request = editingKitId
    ? this.http.put<Kit>(`${this.kitUrl}/${editingKitId}`, payload, {
        withCredentials: true
      })
    : this.http.post<Kit>(this.kitUrl, payload, {
        withCredentials: true
      });

  request.pipe(
    timeout({ first: 15000 }),
    finalize(() => {
      this.saving = false;
      this.cdr.markForCheck();
    })
  ).subscribe({
    next: (savedKit: Kit) => {
      this.saving = false;
      this.successMessage = editingKitId
        ? 'Kit updated successfully.'
        : 'Kit created successfully.';

      const categoryName = this.categories.find(
        category => category.id === Number(this.kitForm.categoryId)
      )?.name ?? '';
      const localKit: Kit = {
        ...savedKit,
        categoryName: savedKit.categoryName || categoryName,
        imagePath: savedKit.imagePath ?? null,
        updatedAt: savedKit.updatedAt ?? new Date().toISOString()
      };

      if (editingKitId) {
        this.kits = this.kits.map(kit => kit.id === editingKitId ? {
          ...kit,
          ...localKit,
          categoryName: localKit.categoryName || kit.categoryName,
          imagePath: localKit.imagePath ?? kit.imagePath
        } : kit);
      } else {
        this.kits = [localKit, ...this.kits];
      }

      this.cancelKitForm();
      this.cdr.detectChanges();
    },
    error: error => {
      this.saving = false;
      this.errorMessage = this.getError(error);
      this.cdr.markForCheck();
    }
  });
}



deleteKit(id: number): void {
  if (!confirm('Are you sure you want to delete this kit?')) {
    return;
  }

  this.clearMessages();

  this.http.delete(`${this.kitUrl}/${id}`, {
    withCredentials: true,
    responseType: 'text'
  }).pipe(
    timeout({ first: 15000 })
  ).subscribe({
    next: () => {
      this.kits = this.kits.map(kit => kit.id === id
        ? { ...kit, isAvailable: false, isPublished: false }
        : kit);
      this.successMessage = 'Kit removed from the public catalog. Existing order history was retained.';
      this.cdr.detectChanges();
    },
    error: error => {
      this.errorMessage = this.getError(error);
      this.cdr.detectChanges();
    }
  });
}


  cancelKitForm(): void {
    this.showKitForm = false;
    this.editingKitId = null;
  }

  // KIT IMAGE MANAGEMENT

  uploadImage(kitId: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

    if (!allowedTypes.includes(file.type)) {
      this.errorMessage = 'Only JPG, PNG and WEBP images are allowed.';
      input.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      this.errorMessage = 'Image must not exceed 5 MB.';
      input.value = '';
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    this.clearMessages();

    this.http.post(`${this.kitUrl}/${kitId}/image`, formData, {
      withCredentials: true
    }).pipe(
      timeout({ first: 15000 })
    ).subscribe({
      next: () => {
        this.successMessage = 'Kit image uploaded successfully.';
        input.value = '';
        this.loadKits();
      },
      error: error => {
        this.errorMessage = this.getError(error);
        input.value = '';
      }
    });
  }

  deleteImage(kitId: number): void {
    if (!confirm('Are you sure you want to delete this image?')) {
      return;
    }

    this.clearMessages();

    this.http.delete(`${this.kitUrl}/${kitId}/image`, {
      withCredentials: true,
      responseType: 'text'
    }).pipe(
      timeout({ first: 15000 })
    ).subscribe({
      next: () => {
        this.successMessage = 'Kit image deleted successfully.';
        this.loadKits();
      },
      error: error => {
        this.errorMessage = this.getError(error);
      }
    });
  }

  getImageUrl(path: string | null): string {
    if (!path) return '';
    return `http://localhost:5088${path}`;
  }

  // CATEGORY MANAGEMENT

  openCreateCategory(): void {
    this.editingCategoryId = null;
    this.categoryForm = {
      name: '',
      description: ''
    };

    this.showCategoryForm = true;
    this.clearMessages();
  }

  editCategory(category: KitCategory): void {
    this.editingCategoryId = category.id;

    this.categoryForm = {
      name: category.name,
      description: category.description ?? ''
    };

    this.showCategoryForm = true;
    this.clearMessages();
  }

  cancelCategoryForm(): void {
    this.showCategoryForm = false;
    this.editingCategoryId = null;
    this.categoryForm = {
      name: '',
      description: ''
    };
  }

saveCategory(): void {
  if (!this.categoryForm.name.trim()) {
    this.errorMessage = 'Category name is required.';
    return;
  }

  const payload = {
    name: this.categoryForm.name.trim(),
    description: this.categoryForm.description.trim() || null
  };

  const editingCategoryId = this.editingCategoryId;

  this.saving = true;
  this.clearMessages();

  const request = editingCategoryId
    ? this.http.put(
        `${this.categoryUrl}/${editingCategoryId}`,
        payload,
        { withCredentials: true }
      )
    : this.http.post(
        this.categoryUrl,
        payload,
        { withCredentials: true }
      );

  request.pipe(
    timeout({ first: 15000 }),
    finalize(() => {
      this.saving = false;
      this.cdr.markForCheck();
    })
  ).subscribe({
   next: () => {
  this.successMessage = editingCategoryId
    ? 'Category updated successfully.'
    : 'Category created successfully.';

  this.cancelCategoryForm();
  this.loadCategories();
  this.cdr.detectChanges();
},
   error: error => {
  this.errorMessage = this.getError(error);
  this.cdr.detectChanges();

    }
  });
}


deleteCategory(id: number): void {
  if (this.deletingCategoryIds.has(id)) {
    return;
  }

  const category = this.categories.find(item => item.id === id);
  if (!category) {
    return;
  }

  const assignedKits = this.kits.filter(kit => kit.categoryId === id);
  const assignedKitCount = assignedKits.length;
  const kitWord = assignedKitCount === 1 ? 'kit' : 'kits';
  const confirmationMessage = assignedKitCount > 0
    ? `Category "${category.name}" has ${assignedKitCount} ${kitWord}. Deleting it will permanently delete those kits and their order lines. Order totals will be recalculated. Continue?`
    : `Delete category "${category.name}"? Any kits assigned to it will also be deleted.`;

  if (!confirm(confirmationMessage)) {
    return;
  }

  this.clearMessages();
  this.deletingCategoryIds.add(id);
  this.categories = this.categories.filter(item => item.id !== id);
  this.kits = this.kits.filter(kit => kit.categoryId !== id);
  this.cdr.detectChanges();

  this.http.delete(`${this.categoryUrl}/${id}`, {
    withCredentials: true,
    responseType: 'text'
  }).pipe(
    timeout({ first: 15000 }),
    finalize(() => {
      this.deletingCategoryIds.delete(id);
      this.cdr.detectChanges();
    })
  ).subscribe({
    next: () => {
      this.successMessage = assignedKitCount > 0
        ? 'Category and its kits deleted successfully.'
        : 'Category deleted successfully.';
      this.cdr.detectChanges();
    },
    error: error => {
      if (
        typeof error === 'object' &&
        error !== null &&
        'status' in error &&
        error.status === 404
      ) {
        this.successMessage = 'Category deleted successfully.';
        this.cdr.detectChanges();
        return;
      }

      this.categories = [...this.categories, category]
        .sort((a, b) => a.name.localeCompare(b.name));
      const restoredKitIds = new Set(assignedKits.map(kit => kit.id));
      this.kits = [
        ...this.kits.filter(kit => !restoredKitIds.has(kit.id)),
        ...assignedKits
      ];
      this.errorMessage = this.getError(error);
      this.cdr.detectChanges();
    }
  });
}

}
