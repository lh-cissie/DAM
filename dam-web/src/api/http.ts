import axios from 'axios'

const http = axios.create({ baseURL: '/', timeout: 10000 })

http.interceptors.request.use(config => {
  const token = localStorage.getItem('dam_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

http.interceptors.response.use(
  res => {
    // Unwrap ApiResponse: { code, message, data } → return data directly
    if (res.data && typeof res.data === 'object' && 'code' in res.data && 'data' in res.data) {
      res.data = res.data.data
    }
    return res
  },
  err => {
    if (err.response?.status === 401 || err.response?.status === 403) {
      localStorage.removeItem('dam_token')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export default http
