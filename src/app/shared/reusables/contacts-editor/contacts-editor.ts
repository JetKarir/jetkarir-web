import { Component, input } from '@angular/core';
import { FormArray, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matAddOutline, matDeleteOutline, matLinkOutline, matMailOutline, matCallOutline } from '@ng-icons/material-symbols/outline';
import { TPipe } from '../../../core/i18n/t.pipe';
import { CONTACT_TYPES, contactError, contactGroup, padContacts } from '../../utils/contacts';
import { ContactType } from '../../../core/models/interface/profile.interface';

/** Email / phone / social rows of a profile-like form, grouped by type, bound to a FormArray. */
@Component({
  selector: 'app-contacts-editor',
  imports: [TPipe, ReactiveFormsModule, NgIcon],
  providers: [provideIcons({ matAddOutline, matDeleteOutline, matLinkOutline, matMailOutline, matCallOutline })],
  templateUrl: './contacts-editor.html',
  styleUrl: './contacts-editor.scss',
})
export class ContactsEditor {
  contacts = input.required<FormArray<FormGroup>>();
  submitted = input(false);

  readonly types = CONTACT_TYPES;
  readonly errorOf = contactError;

  add(type: ContactType) {
    this.contacts().push(contactGroup(type));
  }

  remove(index: number) {
    this.contacts().removeAt(index);
    padContacts(this.contacts());
  }
}
