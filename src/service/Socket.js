import { io } from "socket.io-client";
import ApiService from "@/service/ApiService";

const socket = io(import.meta.env.VITE_APP_WS, {
  transports: ["websocket", "polling"],
  autoConnect: true,
  auth: (cb) => {
    cb({
      token: ApiService.getToken(),
      platform: "web",
    });
  },
  reconnection: true,
  reconnectionAttempts: 10,
  reconnectionDelay: 1000,
});

export default socket;
