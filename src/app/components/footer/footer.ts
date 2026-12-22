
import { Component } from '@angular/core';
import { ADMIN_CONTACT } from '../../config/contact';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [],
  templateUrl: './footer.html',
  styleUrl: './footer.css'
})
export class Footer {
  readonly contact = ADMIN_CONTACT;
}
