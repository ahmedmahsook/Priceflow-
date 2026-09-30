package ws

import (
	"sync"

	"github.com/gofiber/contrib/websocket"
)

type connWrapper struct {
	conn *websocket.Conn
	mu   sync.Mutex
}

func (c *connWrapper) WriteJSON(v interface{}) error {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.conn.WriteJSON(v)
}

type Manager struct {
	mu           sync.RWMutex
	auctionRooms map[string]map[*websocket.Conn]*connWrapper // auctionID -> raw conn -> wrapper
	userConns    map[string]map[*websocket.Conn]*connWrapper // userID -> raw conn -> wrapper
	connUsers    map[*websocket.Conn]string                  // raw conn -> userID (for cleanup lookups)
}

func NewManager() *Manager {
	return &Manager{
		auctionRooms: make(map[string]map[*websocket.Conn]*connWrapper),
		userConns:    make(map[string]map[*websocket.Conn]*connWrapper),
		connUsers:    make(map[*websocket.Conn]string),
	}
}

func (m *Manager) Subscribe(auctionID, userID string, conn *websocket.Conn) {
	m.mu.Lock()
	defer m.mu.Unlock()

	wrapper := &connWrapper{conn: conn}

	if auctionID != "" {
		if m.auctionRooms[auctionID] == nil {
			m.auctionRooms[auctionID] = make(map[*websocket.Conn]*connWrapper)
		}
		m.auctionRooms[auctionID][conn] = wrapper
	}

	if userID != "" {
		if m.userConns[userID] == nil {
			m.userConns[userID] = make(map[*websocket.Conn]*connWrapper)
		}
		m.userConns[userID][conn] = wrapper
		m.connUsers[conn] = userID
	}
}

func (m *Manager) Unsubscribe(auctionID, userID string, conn *websocket.Conn) {
	m.mu.Lock()
	defer m.mu.Unlock()

	if auctionID != "" {
		if room, ok := m.auctionRooms[auctionID]; ok {
			delete(room, conn)
			if len(room) == 0 {
				delete(m.auctionRooms, auctionID)
			}
		}
	}

	uID := userID
	if uID == "" {
		uID = m.connUsers[conn]
	}

	if uID != "" {
		if conns, ok := m.userConns[uID]; ok {
			delete(conns, conn)
			if len(conns) == 0 {
				delete(m.userConns, uID)
			}
		}
	}

	delete(m.connUsers, conn)
}

func (m *Manager) BroadcastAuction(auctionID string, event interface{}) {
	m.mu.RLock()
	room, ok := m.auctionRooms[auctionID]
	if !ok {
		m.mu.RUnlock()
		return
	}
	wrappers := make([]*connWrapper, 0, len(room))
	for _, w := range room {
		wrappers = append(wrappers, w)
	}
	m.mu.RUnlock()

	for _, w := range wrappers {
		_ = w.WriteJSON(event) // TODO: on repeated write failure, trigger cleanup for this conn
	}
}

func (m *Manager) SendToUser(userID string, event interface{}) {
	m.mu.RLock()
	conns, ok := m.userConns[userID]
	if !ok {
		m.mu.RUnlock()
		return
	}
	wrappers := make([]*connWrapper, 0, len(conns))
	for _, w := range conns {
		wrappers = append(wrappers, w)
	}
	m.mu.RUnlock()

	for _, w := range wrappers {
		_ = w.WriteJSON(event)
	}
}