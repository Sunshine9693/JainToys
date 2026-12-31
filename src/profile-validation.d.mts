export type ProfileForm = {
  displayName: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
};
export function validateProfile(values: ProfileForm): ProfileForm;
