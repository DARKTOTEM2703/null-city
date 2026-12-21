package city.room;
import com.fasterxml.jackson.databind.*;import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.*;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import java.util.*;import java.util.concurrent.*;
@Component public class RoomSocketHandler extends TextWebSocketHandler {
 private final ObjectMapper json=new ObjectMapper(); private final Map<String,Set<WebSocketSession>> rooms=new ConcurrentHashMap<>(); private final Map<String,String> membership=new ConcurrentHashMap<>();
 @Override public void afterConnectionClosed(WebSocketSession s,CloseStatus status){String room=membership.remove(s.getId());if(room!=null){var peers=rooms.get(room);if(peers!=null){peers.remove(s);broadcast(room,Map.of("type","peer-left","playerId",s.getId()));if(peers.isEmpty())rooms.remove(room);}}}
 @Override protected void handleTextMessage(WebSocketSession s,TextMessage message)throws Exception {JsonNode n=json.readTree(message.getPayload());String type=n.path("type").asText();if(type.equals("join")){String room=n.path("room").asText().toUpperCase(Locale.ROOT);if(!room.matches("[A-Z0-9]{4,8}"))throw new IllegalArgumentException("Código de sala inválido");var peers=rooms.computeIfAbsent(room,k->ConcurrentHashMap.newKeySet());if(peers.size()>=2&&!peers.contains(s)){s.sendMessage(new TextMessage("{\"type\":\"room-full\"}"));s.close();return;}peers.add(s);membership.put(s.getId(),room);broadcast(room,Map.of("type","peer-joined","playerId",s.getId()));return;}String room=membership.get(s.getId());if(room==null)return;if(!Set.of("move","mission","chat").contains(type))return;ObjectNode safe=(ObjectNode)n.deepCopy();safe.put("playerId",s.getId());broadcast(room,safe);}
 private void broadcast(String room,Object payload){try{String data=payload instanceof String str?str:json.writeValueAsString(payload);for(var peer:rooms.getOrDefault(room,Set.of()))if(peer.isOpen())peer.sendMessage(new TextMessage(data));}catch(Exception ignored){}}
}
