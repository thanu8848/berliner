import importlib.util
from pathlib import Path
from types import SimpleNamespace
import unittest
spec = importlib.util.spec_from_file_location('build_catalog', Path(__file__).parents[1] / 'scripts/build_catalog.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
class CatalogHours(unittest.TestCase):
    def test_optional_hours_are_preserved_verbatim(self):
        handler = module.Places()
        tags = {'name':'Test', 'amenity':'cafe', 'opening_hours':'Mo-Fr 10:00-18:00; PH off || "on appointment"'}
        handler.add(SimpleNamespace(tags=tags),'node/1',[(13.4,52.5)])
        self.assertEqual(handler.places['node/1']['openingHours'],tags['opening_hours'])
        del tags['opening_hours']
        handler.add(SimpleNamespace(tags=tags),'node/2',[(13.4,52.5)])
        self.assertNotIn('openingHours',handler.places['node/2'])
if __name__ == '__main__': unittest.main()
