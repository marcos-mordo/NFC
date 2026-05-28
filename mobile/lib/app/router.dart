import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../core/auth/auth_controller.dart';
import '../core/auth/auth_state.dart';
import '../features/auth/presentation/forgot_password_screen.dart';
import '../features/auth/presentation/login_screen.dart';
import '../features/auth/presentation/register_screen.dart';
import '../features/auth/presentation/reset_password_screen.dart';
import '../features/auth/presentation/splash_screen.dart';
import '../features/auth/presentation/verify_email_screen.dart';
import '../features/home/home_screen.dart';

/// Rutas con nombres tipados — evita strings sueltos por el código.
abstract final class Routes {
  static const splash = '/';
  static const login = '/login';
  static const register = '/register';
  static const forgotPassword = '/forgot-password';
  static const resetPassword = '/reset-password';
  static const verifyEmail = '/verify-email';
  static const home = '/home';
}

/// Listener que invalida el router de GoRouter cuando cambia [AuthState].
/// Permite que las redirecciones declarativas reaccionen a login/logout.
class _AuthListenable extends ChangeNotifier {
  _AuthListenable(this._ref) {
    _sub = _ref.listen<AuthState>(authControllerProvider, (_, __) => notifyListeners());
  }

  final Ref _ref;
  late final ProviderSubscription<AuthState> _sub;

  @override
  void dispose() {
    _sub.close();
    super.dispose();
  }
}

final routerProvider = Provider<GoRouter>((ref) {
  final listenable = _AuthListenable(ref);
  ref.onDispose(listenable.dispose);

  return GoRouter(
    initialLocation: Routes.splash,
    refreshListenable: listenable,
    redirect: (context, state) {
      final auth = ref.read(authControllerProvider);
      final location = state.matchedLocation;

      // Mientras restauramos, dejamos pasar el splash.
      if (auth is AuthInitial) {
        return location == Routes.splash ? null : Routes.splash;
      }

      final loggedIn = auth is AuthAuthenticated;
      final isPublic = _publicRoutes.contains(location) ||
          location.startsWith(Routes.resetPassword) ||
          location.startsWith(Routes.verifyEmail);

      if (!loggedIn && !isPublic) return Routes.login;
      if (loggedIn && (location == Routes.login || location == Routes.register || location == Routes.splash)) {
        return Routes.home;
      }
      return null;
    },
    routes: <RouteBase>[
      GoRoute(path: Routes.splash, builder: (_, __) => const SplashScreen()),
      GoRoute(path: Routes.login, builder: (_, __) => const LoginScreen()),
      GoRoute(path: Routes.register, builder: (_, __) => const RegisterScreen()),
      GoRoute(path: Routes.forgotPassword, builder: (_, __) => const ForgotPasswordScreen()),
      GoRoute(
        path: Routes.resetPassword,
        // Acepta query `?token=...` (deep link desde el email)
        builder: (_, state) => ResetPasswordScreen(token: state.uri.queryParameters['token']),
      ),
      GoRoute(
        path: Routes.verifyEmail,
        builder: (_, state) => VerifyEmailScreen(token: state.uri.queryParameters['token']),
      ),
      GoRoute(path: Routes.home, builder: (_, __) => const HomeScreen()),
    ],
  );
});

const _publicRoutes = <String>{
  Routes.splash,
  Routes.login,
  Routes.register,
  Routes.forgotPassword,
};
