"""Source-level smoke tests; no application services are needed."""
import unittest
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import render


class PromoTests(unittest.TestCase):
    def test_timeline_is_contiguous_and_exactly_thirty_seconds(self):
        self.assertEqual(render.SCENES[0][0], 0)
        self.assertEqual(render.SCENES[-1][1], render.DURATION)
        for left, right in zip(render.SCENES, render.SCENES[1:]):
            self.assertEqual(left[1], right[0])

    def test_all_scene_boundaries_and_midpoints_render(self):
        for start, end, _ in render.SCENES:
            for timestamp in (start, start + .2, (start + end) / 2, end - 1/render.FPS):
                with self.subTest(timestamp=timestamp):
                    image = render.frame(timestamp)
                    self.assertEqual(image.size, (1920, 1080))
                    self.assertEqual(image.mode, 'RGB')

    def test_required_assets_exist(self):
        for name in ('voiceover.mp3', 'DejaVuSans.ttf', 'DejaVuSans-Bold.ttf', 'FONT-LICENSE.txt'):
            self.assertTrue((render.HERE / 'assets' / name).is_file())
        for name in ('13-admin-security-monitoring.png', '02-hr-agent-employees-masked.png'):
            self.assertGreater(render.screenshot(name).width, 0)


if __name__ == '__main__':
    unittest.main()
