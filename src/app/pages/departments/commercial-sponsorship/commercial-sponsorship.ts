
import { Component, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-commercial-sponsorship',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './commercial-sponsorship.html',
  styleUrl: './commercial-sponsorship.css'
})
export class CommercialSponsorship {
  readonly submitted = signal(false);

  submitEnquiry(form: NgForm): void {
    if (form.invalid) {
      form.control.markAllAsTouched();
      return;
    }

    // Frontend demonstration until the backend enquiry API is connected.
    console.log('Commercial and Sponsorship enquiry:', form.value);

    this.submitted.set(true);
    form.resetForm();
  }
}
