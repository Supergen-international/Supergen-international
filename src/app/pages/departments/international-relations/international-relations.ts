
import { Component, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-international-relations',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './international-relations.html',
  styleUrl: './international-relations.css'
})
export class InternationalRelations {
  readonly submitted = signal(false);

  submitEnquiry(form: NgForm): void {
    if (form.invalid) {
      form.control.markAllAsTouched();
      return;
    }

    // Frontend demonstration until the backend enquiry API is connected.
    console.log('International Relations enquiry:', form.value);

    this.submitted.set(true);
    form.resetForm();
  }
}
