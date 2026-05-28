import 'package:flutter/material.dart';

/// Pantalla mínima mostrada mientras el [AuthController] restaura la sesión
/// desde el secure storage. Una vez listo, el router redirige a /login o /home.
class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: <Widget>[
              Icon(Icons.directions_bus_filled, size: 64, color: theme.colorScheme.primary),
              const SizedBox(height: 24),
              Text('NFC Transporte', style: theme.textTheme.headlineSmall),
              const SizedBox(height: 4),
              Text(
                'El Puerto de Santa María',
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: theme.colorScheme.onSurfaceVariant,
                ),
              ),
              const SizedBox(height: 32),
              const CircularProgressIndicator(),
            ],
          ),
        ),
      ),
    );
  }
}
