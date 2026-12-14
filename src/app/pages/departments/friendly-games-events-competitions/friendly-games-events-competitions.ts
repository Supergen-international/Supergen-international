
import { Component, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-friendly-games-events-competitions',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './friendly-games-events-competitions.html',
  styleUrl: './friendly-games-events-competitions.css'
})
export class FriendlyGamesEventsCompetitions {
  readonly submitted = signal(false);

  submitEnquiry(form: NgForm): void {
    if (form.invalid) {
      form.control.markAllAsTouched();
      return;
    }

    // This is a frontend demonstration until an enquiry API is connected.
    console.log('Event enquiry:', form.value);
    this.submitted.set(true);
    form.resetForm();
  }
}
