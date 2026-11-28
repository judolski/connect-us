export type AuthData = {
  id: string;
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  profileImage?: string | null;
  token: string;
  role: string;
};
