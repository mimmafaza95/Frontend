import axios from "axios";

class ApiService {
  static app = null;
  static router = null;
  static isIntercepted = false;
  static impersonateToken = null;

  static init(app, router) {
    this.app = app;
    this.router = router;
    axios.defaults.baseURL = import.meta.env.VITE_APP_BASE_URL;
    axios.defaults.withCredentials = true;

    axios.interceptors.response.use(
      (response) => {
        this.isIntercepted = false;
        return response;
      },
      (error) => {
        const { response, config } = error;
        if (response?.status === 403) {
          const currentToken = this.getToken();
          const requestToken = config?.headers?.["Authorization"]?.split(" ")[1];

          if (currentToken && requestToken && currentToken !== requestToken) {
            return Promise.reject(error);
          }

          if (!this.isIntercepted) {
            this.isIntercepted = true;

            if (!this.isImpersonating()) {
              localStorage.removeItem("accessToken");
              localStorage.removeItem("userId");
            }

            const currentRoute = this.router?.currentRoute?.value?.name;
            const isLoginPage = currentRoute === "login" || window.location.pathname.includes("/login");

            if (!isLoginPage) {
              setTimeout(() => {
                if (this.router) {
                  this.router.push("/login");
                } else {
                  window.location.href = "/login";
                }
                setTimeout(() => { this.isIntercepted = false; }, 2000);
              }, 500);
            } else {
              setTimeout(() => { this.isIntercepted = false; }, 2000);
            }
          }
        }
        return Promise.reject(error);
      }
    );
  }

  static setHeader() {
    const token = this.getToken();
    if (token && token !== "null" && token !== "undefined") {
      axios.defaults.headers.common["Authorization"] = `Bearer ${token}`;
    } else {
      delete axios.defaults.headers.common["Authorization"];
    }
  }

  static getImpersonateToken() {
    if (this.impersonateToken) return this.impersonateToken;
    if (typeof window !== "undefined" && typeof window.name === "string" && window.name.startsWith("isp_impersonate:")) {
      this.impersonateToken = window.name.slice("isp_impersonate:".length);
    }
    return this.impersonateToken || null;
  }

  static setImpersonateToken(token) {
    if (!token) return;
    this.impersonateToken = token;
    if (typeof window !== "undefined") window.name = "isp_impersonate:" + token;
  }

  static clearImpersonateToken() {
    this.impersonateToken = null;
    if (typeof window !== "undefined" && typeof window.name === "string" && window.name.startsWith("isp_impersonate:")) {
      window.name = "";
    }
  }

  static isImpersonating() {
    return !!this.getImpersonateToken();
  }

  static getToken() {
    return this.getImpersonateToken() || localStorage.getItem("accessToken");
  }

  static query(resource, params = {}) {
    return axios.get(resource, params);
  }

  static get(resource, slug = "", options = {}) {
    return axios.get(`${resource}/${slug}`, options);
  }

  static post(resource, params, options = {}) {
    return axios.post(resource, params, options);
  }

  static put(resource, params, options = {}) {
    return axios.put(resource, params, options);
  }

  static delete(resource) {
    return axios.delete(resource);
  }
}

export default ApiService;
