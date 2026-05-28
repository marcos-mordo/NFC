import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../core/session.dart';
import '../features/boarding/boarding_screen.dart';
import '../features/onboarding/onboarding_screen.dart';

abstract final class ValRoutes {
  static const root = '/';
  static const onboarding = '/onboarding';
  static const idle = '/idle';
}

class _SessionListenable extends ChangeNotifier {
  _SessionListenable(this._ref) {
    _sub = _ref.listen<AsyncValue<String?>>(serviceTokenProvider, (_, __) => notifyListeners());
  }

  final Ref _ref;
  late final ProviderSubscription<AsyncValue<String?>> _sub;

  @override
  void dispose() {
    _sub.close();
    super.dispose();
  }
}

final validatorRouterProvider = Provider<GoRouter>((ref) {
  final listenable = _SessionListenable(ref);
  ref.onDispose(listenable.dispose);

  return GoRouter(
    initialLocation: ValRoutes.root,
    refreshListenable: listenable,
    redirect: (context, state) {
      final session = ref.read(serviceTokenProvider);
      return session.maybeWhen(
        data: (token) {
          final loc = state.matchedLocation;
          if (token == null || token.isEmpty) {
            return loc == ValRoutes.onboarding ? null : ValRoutes.onboarding;
          }
          if (loc == ValRoutes.onboarding || loc == ValRoutes.root) {
            return ValRoutes.idle;
          }
          return null;
        },
        orElse: () => null,
      );
    },
    routes: <RouteBase>[
      GoRoute(path: ValRoutes.root, builder: (_, __) => const _Splash()),
      GoRoute(path: ValRoutes.onboarding, builder: (_, __) => const OnboardingScreen()),
      GoRoute(path: ValRoutes.idle, builder: (_, __) => const BoardingScreen()),
    ],
  );
});

class _Splash extends StatelessWidget {
  const _Splash();

  @override
  Widget build(BuildContext context) {
    return const Scaffold(body: Center(child: CircularProgressIndicator()));
  }
}
