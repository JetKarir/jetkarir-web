import { AbstractControl, FormArray, FormControl, FormGroup, ValidationErrors } from '@angular/forms';
import { tr } from '../../core/i18n/i18n.service';
import { ContactType } from '../../core/models/interface/profile.interface';

const PHONE = /^[0-9+()\- ]{6,30}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The contact kinds of a profile, in the order the forms list them. */
export const CONTACT_TYPES: { key: ContactType; label: string; icon: string; placeholder: string }[] = [
  { key: 'email', label: 'Email', icon: 'matMailOutline', placeholder: 'nama@email.com' },
  { key: 'phone', label: 'Telepon', icon: 'matCallOutline', placeholder: '+62 812 3456 7890' },
  { key: 'social', label: 'Social', icon: 'matLinkOutline', placeholder: 'instagram.com/rafiananda' },
];

/** An empty row is fine (it is simply not saved); a filled one has to look like its type. */
export const contactValidator = (group: AbstractControl): ValidationErrors | null => {
  const type = group.get('type')?.value as ContactType;
  const value = ((group.get('value')?.value as string) ?? '').trim();
  if (!value) return null;
  if (type === 'email' && !EMAIL.test(value)) return { email: true };
  if (type === 'phone' && !PHONE.test(value)) return { phone: true };
  return null;
};

export function contactGroup(type: ContactType = 'email', value = '') {
  return new FormGroup(
    {
      type: new FormControl<ContactType>(type, { nonNullable: true }),
      value: new FormControl(value, { nonNullable: true }),
    },
    { validators: contactValidator },
  );
}

/** Every type keeps at least one row to type into. */
export function padContacts(contacts: FormArray<FormGroup>) {
  for (const { key } of CONTACT_TYPES) {
    if (!contacts.controls.some((c) => c.value.type === key)) contacts.push(contactGroup(key));
  }
}

/** The filled rows, ready for the API. */
export function contactValues(contacts: FormArray<FormGroup>) {
  return contacts.controls
    .map((c) => ({ type: c.value.type as ContactType, value: (c.value.value as string).trim() }))
    .filter((c) => c.value);
}

export function contactError(group: AbstractControl): string {
  const errors = group.errors;
  if (!errors) return '';
  if (errors['email']) return tr('Format email tidak valid.');
  if (errors['phone']) return tr('Nomor telepon tidak valid.');
  return tr('Wajib diisi.');
}
