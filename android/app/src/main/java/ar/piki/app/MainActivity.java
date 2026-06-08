package ar.piki.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.os.Build;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        createNotificationChannels();
    }

    /**
     * Android 8+ requires notification channels. We create two:
     *  - piki-orders : high importance — for new orders and rider assignments
     *  - piki-general: default importance — for chat, status updates, etc.
     */
    private void createNotificationChannels() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;

        NotificationManager nm = getSystemService(NotificationManager.class);

        // Orders channel — makes sound and shows heads-up banner
        NotificationChannel orders = new NotificationChannel(
            "piki-orders",
            "Pedidos",
            NotificationManager.IMPORTANCE_HIGH
        );
        orders.setDescription("Nuevos pedidos, asignaciones y actualizaciones importantes");
        orders.enableVibration(true);
        nm.createNotificationChannel(orders);

        // General channel — status updates, chat messages
        NotificationChannel general = new NotificationChannel(
            "piki-general",
            "Notificaciones",
            NotificationManager.IMPORTANCE_DEFAULT
        );
        general.setDescription("Chat, estados de pedido y avisos generales");
        nm.createNotificationChannel(general);
    }
}
