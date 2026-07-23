export function fadeToScene(scene, targetScene, duration = 700) {
  if (scene.cameras.main.isFading) return;

  scene.cameras.main.once('camerafadeoutcomplete', () => {
    scene.scene.start(targetScene);
  });
  scene.cameras.main.fadeOut(duration, 0, 0, 0);
}
