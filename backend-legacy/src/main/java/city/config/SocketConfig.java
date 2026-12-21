package city.config;
import city.room.RoomSocketHandler;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.*;
@Configuration @EnableWebSocket public class SocketConfig implements WebSocketConfigurer {
 private final RoomSocketHandler handler; public SocketConfig(RoomSocketHandler handler){this.handler=handler;}
 public void registerWebSocketHandlers(WebSocketHandlerRegistry registry){registry.addHandler(handler,"/ws").setAllowedOriginPatterns("http://localhost:*");}
}
