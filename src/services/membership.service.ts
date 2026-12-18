import api from './api';

export const membershipService = {
  // Submit membership form
  submitForm: async (formData: any) => {
    const response = await api.post('/membership', formData);
    return response.data;
  },

  // Get user's membership form
  getForm: async () => {
    const response = await api.get('/membership');
    return response.data;
  },

  // Get all membership forms (Admin)
  getAllForms: async (page = 1, limit = 100, search?: string) => {
    const params: any = { page, limit };
    if (search) params.search = search;

    const response = await api.get('/membership/all', { params });
    return response.data;
  },

  // Get a membership form by id (Admin)
  getFormById: async (id: string) => {
    const response = await api.get(`/membership/${id}`);
    return response.data;
  },

  // Update a membership form by id (Admin)
  updateForm: async (id: string, formData: any) => {
    try {
      const response = await api.put(`/membership/${id}`, formData);
      return response.data;
    } catch (error: any) {
      if (error?.status !== 404) {
        throw error;
      }

      const response = await api.put(`/admin/membership/${id}`, formData);
      return response.data;
    }
  },
};
